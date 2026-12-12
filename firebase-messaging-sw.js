importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyBfkqkhk0z8xuritMgzf4Bhf_N2Na-Co-Y",
  authDomain: "stream-2o.firebaseapp.com",
  projectId: "stream-2o",
  storageBucket: "stream-2o.firebasestorage.app",
  messagingSenderId: "6845983758",
  appId: "1:6845983758:web:f0016e044e8aadb192e05f"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || "WatchStream";
  const options = {
    body: payload.notification?.body || "New update on WatchStream.",
    icon: payload.notification?.icon || "/icon-192.png",
    data: {
      url: payload.fcmOptions?.link || "https://watchstream.app"
    }
  };

  self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "https://watchstream.app";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith("https://watchstream.app") && "focus" in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
