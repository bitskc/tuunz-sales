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

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/cards" replace />} />
          <Route path="map" element={<MapPage />} />
          <Route path="cards" element={<CardPage />} />
          <Route path="table" element={<TablePage />} />
          <Route path="saved" element={<SavedPage />} />
          <Route path="post" element={<PostPage />} />
          <Route path="my-listings" element={<MyListingsPage />} />
          <Route path="route" element={<RoutePage />} />
          <Route path="sale/:id" element={<SalePage />} />
          <Route path="collection" element={<CollectionPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
