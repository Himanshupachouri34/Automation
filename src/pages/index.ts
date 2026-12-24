// One place to import page objects from. Add new pages here.
export { BasePage, type Locale } from "./BasePage";
export { HomePage } from "./HomePage";
export { ProductPage } from "./ProductPage";
export { AdminPage } from "./AdminPage";
export { CartPage, CART_STORAGE_KEY, type CartLine } from "./CartPage";
export { CheckoutPage } from "./CheckoutPage";
export { PayPage, MOCK_METHODS, type MockMethod } from "./PayPage";
export { AdminOrdersPage } from "./AdminOrdersPage";
