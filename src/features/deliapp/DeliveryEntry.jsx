import React from 'react';
import { NavLink } from 'react-router-dom';
import bowl from '../../../design/deliapp/mesa-cercana/icono-48.png';
import './entry.css';

export default function DeliveryEntry({onClick}) {
  return <NavLink to="/deliapp" onClick={onClick} className="geobooker-delivery-entry">
    <img src={bowl} width="30" height="30" alt="" />
    <span>DeliApp <small>· Pedir comida</small></span>
  </NavLink>;
}
