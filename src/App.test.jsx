import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import App from './App';

describe('basic test', () => {
  it('should render image', () => {
    expect.assertions(1);
    render(    <BrowserRouter><App /></BrowserRouter>);
    const image = screen.getByRole('img');
    expect(image).toHaveAttribute('src', 'https://ik.imagekit.io/rtteemwtx/tr:h-200,w-200/IMG_3099.jpg?ik-sdk-version=react-1.1.1');
  });
});
