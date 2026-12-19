import type { ThemeId } from "src/themes";

export interface CopilotConfigType {
  target: string;
  integration_id: string;
  mode: "popup" | "inline" | "fullscreen";
  theme?: ThemeId;
  showHeader?: boolean;
  enableAudioMessage: boolean;
  enablePhotoUpload: boolean;
  enableConversations: boolean;
  autoPlayResponses: boolean;
  showSources: boolean;
  expandedSources: boolean;
  apiUrl?: string;
  enableSourcePreview?: boolean;
  enableBotProtection?: boolean;
  onClose?: () => void;
  secrets?: {
    GOOGLE_MAPS_API_KEY?: string;
  };
  showRunLink: boolean;
  showRunTime?: boolean;
  showToolCalls: boolean;
  enableShareConversation: boolean;
  conversationData?: any;
  branding: {
    name?: string;
    title?: string;
    byLine?: string;
    description?: string;
    conversationStarters?: string[];
    fabLabel?: string;
    photoUrl?: string;
    websiteUrl?: string;
    showPoweredByGooey?: boolean;
    colors?: {
      primary: string;
      secondary: string;
    };
    inputPlaceholderText?: string;
  };
  payload?: any;
}
