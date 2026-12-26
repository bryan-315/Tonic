import toast from 'react-hot-toast';

import Icon from '../components/Icon';

// The small message when you tap something that can't work offline:
//   needsConnection('Adding a food needs a connection.');
// The `id` stops the same message from stacking up if it's tapped several times.
const needsConnection = (message) =>
    toast(message, { id: 'needs-connection', icon: <Icon name="offline" /> });

export default needsConnection;
