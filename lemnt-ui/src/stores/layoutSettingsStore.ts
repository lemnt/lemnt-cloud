import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ProSettings } from '@ant-design/pro-components';

export const defaultLayoutSettings: ProSettings = {
  navTheme: 'light',
  colorPrimary: '#255CEF',
  layout: 'mix',
  contentWidth: 'Fluid',
  fixedHeader: false,
  fixSiderbar: true,
  colorWeak: false,
};

interface LayoutSettingsState {
  settings: ProSettings;
}

export const useLayoutSettings = create<LayoutSettingsState>()(
  persist(
    () => ({
      settings: defaultLayoutSettings,
    }),
    {
      name: 'lemnt-layout-settings',
      version: 2,
      migrate: (persistedState) => {
        const previous = (persistedState as Partial<LayoutSettingsState> | undefined)?.settings;
        return {
          settings: {
            ...defaultLayoutSettings,
            ...previous,
            colorPrimary:
              !previous?.colorPrimary || previous.colorPrimary.toLowerCase() === '#1677ff'
                ? defaultLayoutSettings.colorPrimary
                : previous.colorPrimary,
          },
        };
      },
      partialize: (state) => ({ settings: state.settings }),
    },
  ),
);
