import '@servicenow/sdk/global'
import {
    Acl,
    ApplicationMenu,
    DateTimeColumn,
    Password2Column,
    Record,
    ReferenceColumn,
    RestApi,
    ScriptInclude,
    StringColumn,
    Table,
    UiPage,
} from '@servicenow/sdk/core'

/**
 * Scratch table used only as an attachment anchor. Outbound multipart bodies are
 * staged here as attachments so RESTMessageV2 can stream them byte for byte
 * (setRequestBodyFromAttachment), and inbound multipart responses land here via
 * saveResponseBodyAsAttachment. Rows live for the duration of one HTTP call.
 */
export const x_snc_appcopy_buffer = Table({
    name: 'x_snc_appcopy_buffer',
    label: 'App Copy Transfer Buffer',
    display: 'label',
    actions: ['create', 'read', 'delete'],
    schema: {
        label: StringColumn({ label: 'Label', maxLength: 100 }),
    },
})

/**
 * Target instances a user chose to remember ("Remember this target"). One row
 * per owner + url + username (upserted by AppCopyGlider.rememberTarget). The
 * password is a Password2 (two-way encrypted) field: it is decrypted only
 * server side, in AppCopyGlider.resolveTarget, and never returned by any route.
 * Not exposed to the Table API; rows are readable/writable only by their owner.
 */
export const x_snc_appcopy_target = Table({
    name: 'x_snc_appcopy_target',
    label: 'App Copy Saved Target',
    display: 'url',
    allowWebServiceAccess: false,
    schema: {
        url: StringColumn({ label: 'Instance URL', maxLength: 200, mandatory: true }),
        username: StringColumn({ label: 'Username', maxLength: 100, mandatory: true }),
        password: Password2Column({ label: 'Password', maxLength: 255 }),
        owner: ReferenceColumn({
            label: 'Owner',
            referenceTable: 'sys_user',
            mandatory: true,
            default: 'javascript:gs.getUserID()',
        }),
        last_used: DateTimeColumn({ label: 'Last used' }),
    },
    index: [{ name: 'index_owner', element: 'owner', unique: false }],
})

// Owner-only access. adminOverrides is off on purpose: being admin (required
// to open the app) does not let you read someone else's saved credentials.
const OWNER_ONLY = 'answer = !current.owner.nil() && current.owner == gs.getUserID();'
const OWNER_ON_CREATE = 'answer = current.owner.nil() || current.owner == gs.getUserID();'

Acl({
    $id: Now.ID['acl-target-read'],
    type: 'record',
    table: 'x_snc_appcopy_target',
    operation: 'read',
    decisionType: 'allow',
    roles: ['admin'],
    adminOverrides: false,
    script: OWNER_ONLY,
    description: 'Saved targets are readable only by their owner.',
})

Acl({
    $id: Now.ID['acl-target-write'],
    type: 'record',
    table: 'x_snc_appcopy_target',
    operation: 'write',
    decisionType: 'allow',
    roles: ['admin'],
    adminOverrides: false,
    script: OWNER_ONLY,
    description: 'Saved targets are writable only by their owner.',
})

Acl({
    $id: Now.ID['acl-target-create'],
    type: 'record',
    table: 'x_snc_appcopy_target',
    operation: 'create',
    decisionType: 'allow',
    roles: ['admin'],
    adminOverrides: false,
    script: OWNER_ON_CREATE,
    description: 'Saved targets can only be created for yourself.',
})

Acl({
    $id: Now.ID['acl-target-delete'],
    type: 'record',
    table: 'x_snc_appcopy_target',
    operation: 'delete',
    decisionType: 'allow',
    roles: ['admin'],
    adminOverrides: false,
    script: OWNER_ONLY,
    description: 'Saved targets can be deleted only by their owner.',
})

ScriptInclude({
    $id: Now.ID['si-glider'],
    name: 'AppCopyGlider',
    description: 'Proxies Glider sync/state, sync/files and sync/changes/apply calls to a remote instance.',
    active: true,
    clientCallable: false,
    accessibleFrom: 'package_private',
    script: Now.include('../server/AppCopyGlider.js'),
})

// Every appcopy route makes server-side HTTP calls to a caller-chosen host, so
// it is admin-only, like the page. Routes must reference this ACL themselves:
// a route without enforceAcl falls back to the platform default "Scripted REST
// External Default" ACL (any authenticated user), not to the API-level list.
const restAdminOnly = Acl({
    $id: Now.ID['acl-rest-appcopy'],
    type: 'rest_endpoint',
    name: 'x_snc_appcopy.appcopy',
    operation: 'execute',
    decisionType: 'allow',
    roles: ['admin'],
    description: 'App Copier REST API: admin only (the routes proxy HTTP calls to a target instance).',
})

RestApi({
    $id: Now.ID['api-appcopy'],
    name: 'App Copy',
    serviceId: 'appcopy',
    shortDescription: 'Server side bridge to a target instance for copying a Now SDK application.',
    consumes: 'application/json',
    produces: 'application/json',
    active: true,
    enforceAcl: [restAdminOnly],
    routes: [
        {
            $id: Now.ID['api-appcopy-connect'],
            name: 'connect',
            method: 'POST',
            path: '/connect',
            shortDescription: 'Authenticate against the target instance and list its Glider workspaces.',
            script: Now.include('../server/rest/connect.js'),
            enforceAcl: [restAdminOnly],
        },
        {
            $id: Now.ID['api-appcopy-state'],
            name: 'state',
            method: 'POST',
            path: '/state',
            shortDescription: 'Proxy sync/state against the target instance.',
            script: Now.include('../server/rest/state.js'),
            enforceAcl: [restAdminOnly],
        },
        {
            $id: Now.ID['api-appcopy-read'],
            name: 'read',
            method: 'POST',
            path: '/read',
            shortDescription: 'Proxy sync/files against the target instance and return the raw multipart body.',
            script: Now.include('../server/rest/read.js'),
            enforceAcl: [restAdminOnly],
        },
        {
            $id: Now.ID['api-appcopy-create-app'],
            name: 'create app',
            method: 'POST',
            path: '/create-app',
            shortDescription: 'Create a scoped application record on the target instance.',
            script: Now.include('../server/rest/create-app.js'),
            enforceAcl: [restAdminOnly],
        },
        {
            $id: Now.ID['api-appcopy-app'],
            name: 'app',
            method: 'POST',
            path: '/app',
            shortDescription: 'Read an application record (name and scope) from the target instance.',
            script: Now.include('../server/rest/app.js'),
            enforceAcl: [restAdminOnly],
        },
        {
            $id: Now.ID['api-appcopy-buffer'],
            name: 'buffer',
            method: 'POST',
            path: '/buffer',
            shortDescription: 'Create a transfer buffer row for the browser to attach a payload to.',
            script: Now.include('../server/rest/buffer.js'),
            enforceAcl: [restAdminOnly],
        },
        {
            $id: Now.ID['api-appcopy-apply'],
            name: 'apply',
            method: 'POST',
            path: '/apply',
            shortDescription: 'Proxy a prepared multipart sync/changes/apply payload to the target instance.',
            script: Now.include('../server/rest/apply.js'),
            enforceAcl: [restAdminOnly],
        },
        {
            $id: Now.ID['api-appcopy-targets'],
            name: 'targets',
            method: 'POST',
            path: '/targets',
            shortDescription: "List the current user's saved target instances (never includes passwords).",
            script: Now.include('../server/rest/targets.js'),
            enforceAcl: [restAdminOnly],
        },
        {
            $id: Now.ID['api-appcopy-targets-delete'],
            name: 'targets delete',
            method: 'POST',
            path: '/targets/delete',
            shortDescription: "Remove one of the current user's saved target instances.",
            script: Now.include('../server/rest/targets-delete.js'),
            enforceAcl: [restAdminOnly],
        },
    ],
})

const applicationMenu = ApplicationMenu({
    $id: Now.ID['menu-appcopy'],
    title: 'App Copier',
    description: 'Copy a Now SDK application file tree from this instance to another instance.',
    hint: 'Copy an application to another instance',
    roles: ['admin'],
    active: true,
})

Record({
    $id: Now.ID['menu-appcopy-module-copy'],
    table: 'sys_app_module',
    data: {
        title: 'Copy application',
        application: applicationMenu,
        link_type: 'DIRECT',
        query: 'x_snc_appcopy_copier.do',
        hint: 'Browse an application on this instance and copy its files to another instance',
        roles: ['admin'],
        active: true,
        order: 100,
    },
})

UiPage({
    $id: Now.ID['page-copier'],
    endpoint: 'x_snc_appcopy_copier.do',
    category: 'general',
    description: 'Browse a Now SDK application on this instance and copy its files to another instance.',
    direct: true,
    html: Now.include('../server/ui/copier.html'),
    // The page script lives in its own field, not in a <script> block inside
    // html: a CDATA section inside <script> makes the Jelly render fail
    // silently (blank 200), and XML-escaping it instead emits the entities
    // literally into the JS. clientScript is passed through verbatim.
    clientScript: Now.include('../client/copier.client.js'),
})
