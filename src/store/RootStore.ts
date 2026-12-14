import { AuthStore } from './AuthStore/AuthStore'
import { DeliveryCalculatorStore } from './DeliveryCalculatorStore/DeliveryCalculatorStore'

export class RootStore {
    readonly authStore: AuthStore
    readonly deliveryCalculatorStore: DeliveryCalculatorStore

    constructor() {
        this.authStore = new AuthStore()
        this.deliveryCalculatorStore = new DeliveryCalculatorStore()
    }
}

export const rootStore = new RootStore()
