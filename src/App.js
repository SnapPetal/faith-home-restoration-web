import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Home from "./pages/home";
import About from "./pages/about";
import Application from "./pages/application";
import Donation from "./pages/donation";
function App() {
  return (
    <Router>
      <Navbar />
      <Routes>
        <Route exact path="/" component={Home} />
        <Route path="/application" component={Application} />
        <Route path="/donation" component={Donation} />
        <Route path="/about" component={About} />
      </Routes>
    </Router>
  );
}
export default App;
