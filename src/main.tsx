import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { App, StorageError } from './app/App';
import { DataProvider } from './app/context';
import { repository } from './db/repository';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');
const root = createRoot(container);

repository
  .initialize()
  .then(() => repository.closeStaleSessions())
  .then(() =>
    root.render(
      <StrictMode>
        <DataProvider>
          <App />
        </DataProvider>
      </StrictMode>,
    ),
  )
  .catch((error: unknown) => root.render(<StorageError error={error} />));
