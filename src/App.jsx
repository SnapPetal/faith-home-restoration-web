import React from 'react';
import { Routes, Route } from 'react-router-dom';
import {
  Typography,
  Box,
  Grid
} from '@material-ui/core';
import Navbar from './components/Navbar';
import Home from './pages/home';
import About from './pages/about';
import Donation from './pages/donation';
import logo from './logo.svg';

function App() {
  return (
    <>
      <Box sx={{ flexGrow: 1 }}>
        <Grid container spacing={2}>
          <Grid item xs={4}>
            <img src={logo} width={100} height={100} alt="Faith Home Restoration" />
          </Grid>
          <Grid item xs={8}>
            <Typography variant="h1">Faith Home Restoration</Typography>
          </Grid>
          <Grid item xs={8}>
            <Typography variant="h6">From Recovery to Stability</Typography>
          </Grid>
        </Grid>
      </Box>
      <Navbar />
      <Routes>
        <Route exact path="/" element={<Home />} />
        <Route path="/donation" element={<Donation />} />
        <Route path="/about" element={<About />} />
      </Routes>
    </>
  );
}
export default App;
