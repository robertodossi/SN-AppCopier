/**
 * POST /api/x_snc_appcopy/appcopy/connect
 * body: { target: { url, user, pass } | { id }, remember?: boolean (default true) }
 * -> { userId, userName, displayName, workspaces: [{name, uri, checksum, size, updatedAt}],
 *      savedTarget: { id } | null }
 *
 * On success, typed credentials are remembered for the current user (unless
 * remember === false) and a saved target gets its last_used bumped. The
 * password is never part of the response.
 */
;(function process(/* RESTAPIRequest */ request, /* RESTAPIResponse */ response) {
    AppCopyGlider.serve(request, response, function (client, body) {
        var result = client.connect()
        result.savedTarget = client.rememberTarget(body.remember !== false)
        return result
    })
})(request, response)
