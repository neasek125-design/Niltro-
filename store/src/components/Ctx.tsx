"use client";
import { createContext, useContext } from "react";
import { dict, type Dict, type Lang } from "@/lib/i18n";
const C = createContext<Lang>("he");
export const LangProvider = C.Provider;
export const useLang = () => useContext(C);
export const useT = (): Dict => dict[useContext(C)];
