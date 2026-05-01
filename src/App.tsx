/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import MapPage from './pages/MapPage';
import CardPage from './pages/CardPage';
import TablePage from './pages/TablePage';
import SavedPage from './pages/SavedPage';
import PostPage from './pages/PostPage';
import MyListingsPage from './pages/MyListingsPage';
import RoutePage from './pages/RoutePage';
import SalePage from './pages/SalePage';
import CollectionPage from './pages/CollectionPage';
import EventCardPage from './pages/EventCardPage';
import EventTablePage from './pages/EventTablePage';
import EventMapPage from './pages/EventMapPage';
import PostEventPage from './pages/PostEventPage';
import MyEventsPage from './pages/MyEventsPage';
import EventPage from './pages/EventPage';
import SavedEventsPage from './pages/SavedEventsPage';
import AdminPage from './pages/AdminPage';
import NotFoundPage from './pages/NotFoundPage';
import AuthCallbackPage from './pages/AuthCallbackPage';

const defaultRoute = window.location.hostname.startsWith('events') ? '/events' : '/table';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to={defaultRoute} replace />} />
          <Route path="map" element={<MapPage />} />
          <Route path="cards" element={<CardPage />} />
          <Route path="table" element={<TablePage />} />
          <Route path="saved" element={<SavedPage />} />
          <Route path="post" element={<PostPage />} />
          <Route path="my-listings" element={<MyListingsPage />} />
          <Route path="route" element={<RoutePage />} />
          <Route path="sale/:id" element={<SalePage />} />
          <Route path="collection" element={<CollectionPage />} />
          <Route path="events" element={<EventCardPage />} />
          <Route path="events/table" element={<EventTablePage />} />
          <Route path="events/map" element={<EventMapPage />} />
          <Route path="events/post" element={<PostEventPage />} />
          <Route path="events/my-events" element={<MyEventsPage />} />
          <Route path="events/saved" element={<SavedEventsPage />} />
          <Route path="events/:id" element={<EventPage />} />
          <Route path="admin" element={<AdminPage />} />
          <Route path="auth/callback" element={<AuthCallbackPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
