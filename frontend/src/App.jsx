import {Routes, Route} from 'react-router-dom'
import Lobby from './screens/Lobby.jsx'
import Room from './screens/Room.jsx'
import HungUp from './screens/HungUp.jsx'

function App() {
    return <div>
        <Routes>
          <Route path='/' element={<Lobby/>} />
          <Route path='/room/:roomId' element={<Room/>} />
          <Route path='/hungUp' element={<HungUp/>} />
        </Routes>
    </div>
}

export default App
