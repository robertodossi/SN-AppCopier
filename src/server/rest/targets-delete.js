/**
 * POST /api/x_snc_appcopy/appcopy/targets/delete
 * body: { id }
 * -> { id, deleted: true }   (only targets owned by the current user)
 */
;(function process(/* RESTAPIRequest */ request, /* RESTAPIResponse */ response) {
    AppCopyGlider.serve(request, response, function (client, body) {
        return AppCopyGlider.deleteTarget(body.id)
    })
})(request, response)
