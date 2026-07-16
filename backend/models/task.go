package models

import "time"

type Task struct {
	ID              uint   `gorm:"primaryKey" json:"id"`
	Creator         string `gorm:"size:42;not null" json:"creator"`
	Freelancer      string `gorm:"size:42;default:''" json:"freelancer"`
	Reward          string `gorm:"size:78;not null" json:"reward"`
	Title           string `gorm:"type:text;not null" json:"title"`
	WorkLink        string `gorm:"type:text;default:''" json:"workLink"`
	Deadline        int64  `gorm:"not null" json:"deadline"`
	State           uint8  `gorm:"not null" json:"state"`
	CreatedAtBlock  uint64 `gorm:"default:0" json:"createdAtBlock"`
	UpdatedAt       time.Time `json:"updatedAt"`
}

type TaskEvent struct {
	ID          uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	TaskID      uint      `gorm:"index;not null" json:"taskId"`
	EventName   string    `gorm:"size:50;not null" json:"eventName"`
	EventData   string    `gorm:"type:jsonb;default:'{}'" json:"eventData"`
	TxHash      string    `gorm:"size:66;default:''" json:"txHash"`
	BlockNumber uint64    `gorm:"default:0" json:"blockNumber"`
	CreatedAt   time.Time `json:"createdAt"`
}

type User struct {
	Address   string    `gorm:"primaryKey;size:42" json:"address"`
	Nickname  string    `gorm:"size:100;default:''" json:"nickname"`
	AvatarCID string    `gorm:"size:100;default:''" json:"avatarCid"`
	CreatedAt time.Time `json:"createdAt"`
}
