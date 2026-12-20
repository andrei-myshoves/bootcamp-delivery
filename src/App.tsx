import { createRouter, RouterProvider } from '@tanstack/react-router'
import { I18nProvider } from '@/app/providers/I18nProvider'
import { ErrorBoundary } from '@/app/providers/error-boundary/ErrorBoundary'
import { StoreProvider } from '@/app/providers/StoreProvider'
import { routeTree } from '@/routeTree.gen'

const router = createRouter({
    routeTree,
})

declare module '@tanstack/react-router' {
    interface Register {
        router: typeof router
    }
}

function App() {
    return (
        <I18nProvider>
            <ErrorBoundary>
                <StoreProvider>
                    <RouterProvider router={router} />
                </StoreProvider>
            </ErrorBoundary>
        </I18nProvider>
    )
}

export default App
