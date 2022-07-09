
import React from 'react'
import { IKImage, IKContext } from 'imagekitio-react'

class Home extends React.Component {
    render() {
        return (
            <>
                <IKContext urlEndpoint="https://ik.imagekit.io/rtteemwtx/">
                    <IKImage path="/IMG_3099.jpg" transformation={[{
                        "height": "200",
                        "width": "200"
                    }]} />
                </IKContext>
            </>
        );
    }
}

export default Home;
