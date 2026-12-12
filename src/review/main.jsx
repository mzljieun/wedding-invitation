import { createRoot } from 'react-dom/client';
import WeddingExperience from '../app/WeddingExperience.jsx';
import { createReviewApi } from './api.js';
import '../styles/global.css';

const reviewApi = createReviewApi(window.location.origin);
createRoot(document.getElementById('root')).render(<WeddingExperience galleryApi={reviewApi} detailsApi={reviewApi} />);
