import ky from 'ky'

import { readSessionToken } from '@/shared/api/ky/session-token'

export const apiClientV1 = ky.extend({
    prefix: '/api/v1',

    headers: {
        'Content-Type': 'application/json',
    },
})

export const authorizedApiClientV1 = apiClientV1.extend({
    hooks: {
        beforeRequest: [
            ({ request }) => {
                const token = readSessionToken()

                if (token) {
                    request.headers.set('Authorization', `Bearer ${token}`)
                }
            },
        ],
    },
})
