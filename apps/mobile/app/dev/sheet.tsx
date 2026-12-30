import { useRouter } from 'expo-router';
import { GallerySheet } from '../../src/screens/gallery/sheet';

export default function SheetRoute() {
  const router = useRouter();
  return <GallerySheet onClose={() => router.back()} />;
}
