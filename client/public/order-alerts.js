self.addEventListener('push',event=>{
 if(event.data?.text()!=='new-order')return
 event.waitUntil(self.registration.showNotification('Growbhaya',{body:'New order received. Open your workspace to review.',tag:'gb-order'}))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil(self.clients.openWindow('/dashboard/operations'))
})
