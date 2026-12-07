/**
 * POST /api/x_snc_appcopy/appcopy/targets
 * body: {}
 * -> { targets: [{ id, url, username, lastUsed }] }  (current user only, most recent first)
 *
 * Passwords are never returned, not even encrypted.
 */
;(function process(/* RESTAPIRequest */ request, /* RESTAPIResponse */ response) {
    AppCopyGlider.serve(request, response, function () {
        return { targets: AppCopyGlider.listTargets() }
    })
})(request, response)
