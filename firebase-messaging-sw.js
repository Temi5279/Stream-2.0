importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyBfkqkhk0z8xuritMgzf4Bhf_N2Na-Co-Y",
  authDomain: "auth.watchstream.app",
  projectId: "stream-2o",
  storageBucket: "stream-2o.firebasestorage.app",
  messagingSenderId: "6845983758",
  appId: "1:6845983758:web:f0016e044e8aadb192e05f"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || "WatchStream";
  const targetUrl =
    payload.data?.url ||
    payload.data?.link ||
    payload.fcmOptions?.link ||
    "https://watchstream.app";

  const options = {
    body: payload.notification?.body || "New update on WatchStream.",
    icon: payload.notification?.icon || "/icon-192.png",
    data: { url: targetUrl }
  };

  self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "https://watchstream.app";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.focus();
          if ("navigate" in client && client.url !== targetUrl) {
            return client.navigate(targetUrl);
          }
          return;
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
