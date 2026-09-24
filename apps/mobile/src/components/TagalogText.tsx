import { Text, type TextProps } from "react-native";

/**
 * Text in the target language. VoiceOver switches to a Filipino voice for it
 * instead of reading Tagalog with English phonetics (M-10); TalkBack ignores
 * the prop. Only wrap text that is known to be Tagalog — guessing from the
 * script would mislabel English.
 */
export function TagalogText(props: TextProps) {
  return <Text accessibilityLanguage="fil-PH" {...props} />;
}
