import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import App from './App';

describe('basic test', () => {
  it('should render image', () => {
    render(<BrowserRouter><App /></BrowserRouter>);
    const image = screen.getByTestId('testImage');
    expect(image).toHaveAttribute('alt', 'Faith Home Restoration');
  });
});
