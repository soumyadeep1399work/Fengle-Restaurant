import { createContext, useContext } from 'react';
import { MenuItem } from '../types';

/**
 * The item and category sheets are full-screen overlays that the app shell owns (so they cover the tab bar and the status bar);
 * Menu Management asks the shell to open them through this.
 */
export interface MenuSheets {
  addItem: () => void;
  editItem: (item: MenuItem) => void;
  addCategory: () => void;
  /** Bumped by the shell after an item or category is saved, so the list reloads. */
  version: number;
}

export const MenuSheetsContext = createContext<MenuSheets>({ addItem: () => {}, editItem: () => {}, addCategory: () => {}, version: 0 });
export const useMenuSheets = () => useContext(MenuSheetsContext);
