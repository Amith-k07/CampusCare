import { ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import logo from '../assets/campuscare-logo.png'
export function Brand() { return <Link to="/" className="brand" aria-label="CampusCare home"><span className="brand-mark"><img src={logo} alt="CampusCare logo" /></span><span>Campus<span>Care</span></span></Link> }
