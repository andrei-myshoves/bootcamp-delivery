import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'

import { Footer } from './Footer'

const meta = {
    title: 'Layout/Footer',
    component: Footer,
    args: {
        className: '!static !block',
    },
    decorators: [
        Story => (
            <div className="bg-background mx-auto max-w-md border">
                <Story />
            </div>
        ),
    ],
    parameters: {
        layout: 'fullscreen',
    },
} satisfies Meta<typeof Footer>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** Opens the story on a checkout step, where the footer is the «Итого» panel instead of the tab bar. */
const onCheckoutStep: Decorator = Story => {
    const router = createRouter({
        routeTree: createRootRoute({ component: Story }),
        history: createMemoryHistory({ initialEntries: ['/recipient'] }),
    })

    return <RouterProvider router={router} />
}

/** Figma «Drawer» of the mobile checkout steps: total price and the step question. */
export const CheckoutPanel: Story = {
    decorators: [onCheckoutStep],
}
