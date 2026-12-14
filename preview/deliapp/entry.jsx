import React from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Navigate,Route,Routes} from 'react-router-dom';
import DeliApp from '../../src/features/deliapp/DeliApp';
import DeliveryEntry from '../../src/features/deliapp/DeliveryEntry';
createRoot(document.getElementById('root')).render(<BrowserRouter><header className="preview-nav"><nav aria-label="Geobooker"><img src="/geobooker.png" alt="Geobooker"/><DeliveryEntry/></nav></header><Routes><Route path="/deliapp/*" element={<DeliApp/>}/><Route path="*" element={<Navigate to="/deliapp" replace/>}/></Routes></BrowserRouter>);
