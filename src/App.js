import { IKImage, IKContext } from 'imagekitio-react'
import './App.css';

function App() {
  return (
    <div className="App">
      <header className="App-header">
        <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx/">
          <IKImage path="/IMG_3099.jpg" transformation={[{
            "height": "200",
            "width": "200"
          }]} />
        </IKContext>
      </header>
    </div>
  );
}

export default App;
