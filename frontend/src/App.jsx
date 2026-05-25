import { Toaster } from 'react-hot-toast';
import ResearchPage from './pages/ResearchPage';

export default function App() {
  return (
    <>
      <ResearchPage />
      <Toaster position="top-right" />
    </>
  );
}
