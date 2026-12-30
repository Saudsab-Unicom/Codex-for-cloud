declare module 'claude-code' {
  interface PluginState {
    'arabic-interface': {
      isOn: boolean
      isOpen: StateFamily<boolean>
    }
  }
}
