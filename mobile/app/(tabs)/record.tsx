// Placeholder route for the centre tab. The tab press is intercepted in (tabs)/_layout.tsx
// and opens the full-screen recorder at /record instead.
import { Redirect } from 'expo-router';

export default function RecordTab() {
  return <Redirect href="/record" />;
}
