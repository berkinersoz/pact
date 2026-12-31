import { useRouter } from 'expo-router';
import { Gallery } from '../../src/screens/gallery';

export default function GalleryRoute() {
  const router = useRouter();
  return <Gallery onSheet={() => router.push('/dev/sheet')} />;
}
