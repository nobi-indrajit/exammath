import React from 'react';
import { createRoot } from 'react-dom/client';
import { FileRouter } from '@instinct/files';
import { App } from './App';
import './style.css';

import {recoverPortableRestore} from './DriveSnapshot';
try{recoverPortableRestore(window.localStorage);}catch{/* Storage state is handled by the app. */}
createRoot(document.getElementById('root')!).render(<FileRouter><App /></FileRouter>);
