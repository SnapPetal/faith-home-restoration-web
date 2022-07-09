import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Home from './pages/home';
import About from './pages/about';
import Donation from './pages/donation';

function App() {
  return (
    <div>
      <Navbar />
      <Routes>
        <Route exact path="/" element={<Home />} />
        <Route path="/donation" element={<Donation />} />
        <Route path="/about" element={<About />} />
      </Routes>
    </div>
  );
}
export default App;
