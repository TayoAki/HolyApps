import { Redirect } from 'expo-router';

/** The centre tab opens the Add sheet (ADD-01); this route only exists for the tab bar. */
export default function AddTab() {
  return <Redirect href="/add" />;
}
