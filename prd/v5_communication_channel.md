# Communication Channel
Communication channel between entities is necessary to increase user engagement, retention, and trust. Manager, trainer, and trainee must be able to communicate each other.

## Goal
### Chat Platform
It will be used as bidirectional unicast communication channel with below specification:
#### Chat Box
- Chat box is hidden when it is not being used
- While hidden, the chat box appears as a floating panel
- When clicked, it expands and shot a chat box
- User can type directly in textbox at the bottom of the box
#### Chat List Page
- A page to list all chat rooms
- It shows each chat room as an item represented by the chat partner name, the last message, and the last message time
- The item must be green colored when a new message from partner isn't read yet
- And grey colored when the opposite
#### Restriction
- A manager can chat all trainers and trainees
- A trainer can chat all trainers but can only chat trainees who are handled by them
- A trainee can only chat their trainer and the manager.

### Notification
It will be used as unidirectional broadcast from manager to trainers and trainees with below specification:
#### Notification Page
- A manager will can access a notification page from the menu
- A manager can input a notification message from that page and push a button to send it
#### Notification Badge
- Manager, trainer and trainee will have a notification badge beside their avatar
- When a new notification exists, the badge turn green, and will back to normal color after opened
- When clicked, the badge will show notification list
- A notification item in the list will have green color if hasn't been read, and turn to normal color when has been read by opening the badge
- No "read message" feature is necessary right now
