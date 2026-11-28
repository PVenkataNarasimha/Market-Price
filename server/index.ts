import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import Expo, { ExpoPushMessage } from 'expo-server-sdk';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const expo = new Expo();

mongoose.connect(process.env.MONGODB_URI as string)
  .then(() => console.log('MongoDB connected'))
  .catch((err) => console.log('MongoDB connection error:', err));

// Define Schema
const PriceSchema = new mongoose.Schema({
  date: { type: String, required: true },
  district: { type: String, required: true },
  broiler: { type: [Number], required: true },
  skin: { type: Number, required: true },
  skinless: { type: Number, required: true },
  egg: { type: Number, default: 0 }
}, { timestamps: true });
const Price = mongoose.model('Price', PriceSchema);

const PushTokenSchema = new mongoose.Schema({
  token: { type: String, required: true, unique: true },
  platform: { type: String, default: 'unknown' }
}, { timestamps: true });
const PushToken = mongoose.model('PushToken', PushTokenSchema);

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'user'], default: 'user' }
});
const User = mongoose.model('User', UserSchema);

async function sendPriceUpdateNotifications(priceDoc: {
  _id: unknown;
  date: string;
  district: string;
  broiler: number[];
  skin: number;
  skinless: number;
  egg?: number;
}) {
  const tokenDocs = await PushToken.find().lean();
  const validTokens: string[] = [];

  for (const doc of tokenDocs) {
    if (Expo.isExpoPushToken(doc.token)) {
      validTokens.push(doc.token);
    }
  }

  if (validTokens.length === 0) {
    return { sent: 0, failed: 0 };
  }

  const broilerText = Array.isArray(priceDoc.broiler) ? priceDoc.broiler.join(' / ') : '';
  const eggPart = priceDoc.egg !== undefined && priceDoc.egg !== null ? ` | Egg: ${priceDoc.egg}` : '';

  const messages: ExpoPushMessage[] = validTokens.map((token) => ({
    to: token,
    sound: 'default',
    priority: 'high',
    channelId: 'default',
    title: `New Market Prices Out! (${priceDoc.date})`,
    body: `${priceDoc.district} — Broiler: ${broilerText} | Skin: ${priceDoc.skin} | Skinless: ${priceDoc.skinless}${eggPart}`,
    data: {
      screen: '/(user)/prices',
      priceId: String(priceDoc._id),
      date: priceDoc.date,
    },
  }));

  const chunks = expo.chunkPushNotifications(messages);
  let sent = 0;
  let failed = 0;
  const invalidTokens: string[] = [];

  for (const chunk of chunks) {
    try {
      const tickets = await expo.sendPushNotificationsAsync(chunk);
      tickets.forEach((ticket, idx) => {
        if (ticket.status === 'ok') {
          sent += 1;
        } else {
          failed += 1;
          console.error('Push notification ticket error:', ticket.message, ticket.details);
          if (ticket.details?.error === 'DeviceNotRegistered') {
            const target = chunk[idx]?.to;
            if (typeof target === 'string') {
              invalidTokens.push(target);
            }
          }
        }
      });
    } catch (err) {
      failed += chunk.length;
      console.error('Push notification chunk error:', err);
    }
  }

  if (invalidTokens.length > 0) {
    await PushToken.deleteMany({ token: { $in: invalidTokens } });
  }

  return { sent, failed };
}

// Routes
app.get('/', (req, res) => {
  res.send('Chicken Price API is Running...');
});

app.post('/api/push-tokens', async (req, res) => {
  try {
    const { token, platform } = req.body;
    if (!token || !Expo.isExpoPushToken(token)) {
      res.status(400).json({ message: 'Valid Expo push token is required' });
      return;
    }

    await PushToken.findOneAndUpdate(
      { token },
      { token, platform: platform || 'unknown' },
      { returnDocument: 'after', upsert: true }
    );

    res.status(200).json({ message: 'Push token registered' });
  } catch (error: any) {
    console.error('Push Token Registration Error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/prices', async (req, res) => {
  try {
    const prices = await Price.find().sort({ updatedAt: -1 });
    res.json(prices);
  } catch (error: any) {
    console.error('Fetch Prices Error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/prices', async (req, res) => {
  try {
    const { date, district, broiler, skin, skinless, egg, notify } = req.body;
    const updatedPrice = await Price.findOneAndUpdate(
      { date },
      { date, district, broiler, skin, skinless, egg: Number(egg) || 0 },
      { returnDocument: 'after', upsert: true }
    );

    let notificationStats = { sent: 0, failed: 0 };
    if (notify !== false && updatedPrice) {
      try {
        notificationStats = await sendPriceUpdateNotifications({
          _id: updatedPrice._id,
          date: updatedPrice.date,
          district: updatedPrice.district,
          broiler: updatedPrice.broiler,
          skin: updatedPrice.skin,
          skinless: updatedPrice.skinless,
          egg: updatedPrice.egg,
        });
      } catch (notifyErr) {
        console.error('Failed to send price notifications:', notifyErr);
      }
    }

    res.status(200).json({ ...updatedPrice.toObject(), notificationStats });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error' });
  }
});

app.put('/api/prices/:id', async (req, res) => {
  try {
    const { date, district, broiler, skin, skinless, egg } = req.body;
    const updatedPrice = await Price.findByIdAndUpdate(
      req.params.id,
      { date, district, broiler, skin, skinless, egg: Number(egg) || 0 },
      { returnDocument: 'after' }
    );
    res.json(updatedPrice);
  } catch (error: any) {
    res.status(500).json({ message: 'Server error' });
  }
});

app.delete('/api/prices/:id', async (req, res) => {
  try {
    await Price.findByIdAndDelete(req.params.id);
    res.json({ message: 'Item deleted' });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error' });
  }
});


const FeedbackSchema = new mongoose.Schema({
  name: { type: String, required: true },
  city: { type: String, required: true },
  phone: { type: String, required: true },
  comments: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});
const Feedback = mongoose.model('Feedback', FeedbackSchema);

// Routes
app.get('/api/feedback', async (req, res) => {
  try {
    const feedback = await Feedback.find().sort({ createdAt: -1 });
    res.json(feedback);
  } catch (error: any) {
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/feedback', async (req, res) => {
  try {
    const { name, city, phone, comments } = req.body;
    const newFeedback = new Feedback({ name, city, phone, comments });
    await newFeedback.save();
    res.status(201).json(newFeedback);
  } catch (error: any) {
    res.status(500).json({ message: 'Server error' });
  }
});

app.delete('/api/feedback/:id', async (req, res) => {
  try {
    await Feedback.findByIdAndDelete(req.params.id);
    res.json({ message: 'Feedback deleted' });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username, password });
    if (user) {
      res.json({ id: user._id, username: user.username, role: user.role });
    } else {
      res.status(401).json({ message: 'Invalid credentials' });
    }
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
