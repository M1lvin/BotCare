import { create } from "zustand";

interface BuilderState {
  connectedChannel: "telegram" | "whatsapp" | null;
  setConnectedChannel: (channel: "telegram" | "whatsapp") => void;
}

export const useBuilderStore = create<BuilderState>((set) => ({
  connectedChannel: null,
  setConnectedChannel: (channel) => set({ connectedChannel: channel })
}));
