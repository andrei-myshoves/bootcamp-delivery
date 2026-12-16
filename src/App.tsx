import { createRouter, RouterProvider } from '@tanstack/react-router'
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
        <ErrorBoundary>
            <StoreProvider>
                <RouterProvider router={router} />
            </StoreProvider>
        </ErrorBoundary>
    )
}

export default App
