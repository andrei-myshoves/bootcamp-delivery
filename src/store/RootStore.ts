import { AppStore } from './AppStore'
import { AuthStore } from './AuthStore'
import { DeliveryCalculatorStore } from './DeliveryCalculatorStore'

export class RootStore {
    readonly appStore: AppStore
    readonly authStore: AuthStore
    readonly deliveryCalculatorStore: DeliveryCalculatorStore

    constructor() {
        this.appStore = new AppStore()
        this.authStore = new AuthStore()
        this.deliveryCalculatorStore = new DeliveryCalculatorStore()
    }
}

export const rootStore = new RootStore()
