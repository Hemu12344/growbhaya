// Isolated public entry point. No workspace routes, owner login or dashboard provider.
import './light.css'
import './release.css'
import './index.css'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Route,Routes} from 'react-router-dom'
import {PublicPresence} from './Presence'
import api from './src/services/api'
api.defaults.baseURL='/api'
createRoot(document.getElementById('root')).render(<BrowserRouter><Routes>
 <Route path="/p/:slug/:section?" element={<PublicPresence/>}/>
 <Route path="*" element={<a href="/">Return home</a>}/>
</Routes></BrowserRouter>)
