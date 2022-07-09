import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Home from './pages/home';
import About from './pages/about';
import Donation from './pages/donation';
import logo from './logo.svg';

function App() {
  return (
    <>
      <img src={logo} width={100} height={100} alt="Faith Home Restoration" />
      <Routes>
        <Route exact path="/" element={<Home />} />
        <Route path="/donation" element={<Donation />} />
        <Route path="/about" element={<About />} />
      </Routes>
    </>
  );
}
export default App;
