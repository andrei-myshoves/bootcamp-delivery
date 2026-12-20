import type { PropsWithChildren } from 'react'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'

import { I18nProvider } from '@/app/providers/I18nProvider'
import { routeTree } from '@/routeTree.gen'

export function ComponentWrapper({ children }: PropsWithChildren) {
    const router = createRouter({
        routeTree,
        history: createMemoryHistory({
            initialEntries: ['/'],
        }),
    })

    return (
        <I18nProvider>
            <RouterProvider router={router} />
            {children}
        </I18nProvider>
    )
}
