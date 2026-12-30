import { copy } from '../src/copy';
import { Loading } from '../src/ui';

/** The root layout redirects from here once it knows where the user belongs. */
export default function Index() {
  return <Loading label={copy.loading} />;
}
