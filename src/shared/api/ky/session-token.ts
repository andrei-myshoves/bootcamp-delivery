const SESSION_TOKEN_KEY = 'sessionToken'

export const readSessionToken = (): string | null => {
    try {
        const token = localStorage.getItem(SESSION_TOKEN_KEY)

        return token?.trim() ? token : null
    } catch (error) {
        if (error instanceof DOMException) {
            return null
        }

        throw error
    }
}

export const saveSessionToken = (token: string) => {
    try {
        localStorage.setItem(SESSION_TOKEN_KEY, token)
    } catch (error) {
        if (!(error instanceof DOMException)) {
            throw error
        }
    }
}

export const clearSessionToken = () => {
    try {
        localStorage.removeItem(SESSION_TOKEN_KEY)
    } catch (error) {
        if (!(error instanceof DOMException)) {
            throw error
        }
    }
}
