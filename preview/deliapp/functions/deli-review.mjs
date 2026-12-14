import {getDeployStore} from '@netlify/blobs';
import {handle} from '../api.mjs';
export default request=>handle(request,getDeployStore({consistency:'strong'}));
