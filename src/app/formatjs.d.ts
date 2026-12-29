import type { MessageId } from './i18n'

declare global {
    namespace FormatjsIntl {
        interface Message {
            ids: MessageId
        }
    }
}
