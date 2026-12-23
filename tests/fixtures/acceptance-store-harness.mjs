const harness = () => globalThis.__task10StoreHarness

export const useState = (...args) => harness().react.useState(...args)
export const useRef = (...args) => harness().react.useRef(...args)
export const useEffect = (...args) => harness().react.useEffect(...args)
export const useEditorLease = () => harness().lease
export const save = (...args) => harness().save(...args)
export class LeaseLost extends Error {}
