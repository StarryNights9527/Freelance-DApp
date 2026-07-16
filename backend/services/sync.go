package services

import (
	"context"
	"encoding/json"
	"fmt"
	"math/big"
	"freelancer-backend/config"
	"freelancer-backend/models"
	"log"
	"strings"
	"time"

	"github.com/ethereum/go-ethereum"
	"github.com/ethereum/go-ethereum/accounts/abi"
	"github.com/ethereum/go-ethereum/common"
	ethTypes "github.com/ethereum/go-ethereum/core/types"
	"github.com/ethereum/go-ethereum/ethclient"
	"gorm.io/gorm"
)

// Simplified contract ABI — only the events we need
const contractABI = `[{"anonymous":false,"inputs":[{"indexed":true,"internalType":"uint256","name":"taskId","type":"uint256"},{"indexed":true,"internalType":"address","name":"creator","type":"address"},{"indexed":false,"internalType":"uint256","name":"reward","type":"uint256"},{"indexed":false,"internalType":"string","name":"title","type":"string"}],"name":"TaskCreated","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"uint256","name":"taskId","type":"uint256"},{"indexed":true,"internalType":"address","name":"freelancer","type":"address"},{"indexed":false,"internalType":"string","name":"workLink","type":"string"}],"name":"WorkSubmitted","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"uint256","name":"taskId","type":"uint256"},{"indexed":true,"internalType":"address","name":"freelancer","type":"address"},{"indexed":false,"internalType":"uint256","name":"reward","type":"uint256"}],"name":"WorkApproved","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"uint256","name":"taskId","type":"uint256"},{"indexed":true,"internalType":"address","name":"creator","type":"address"}],"name":"TaskCancelled","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"uint256","name":"taskId","type":"uint256"},{"indexed":true,"internalType":"address","name":"creator","type":"address"}],"name":"TaskRefunded","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"uint256","name":"taskId","type":"uint256"},{"indexed":true,"internalType":"address","name":"freelancer","type":"address"}],"name":"TaskDisputed","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"uint256","name":"taskId","type":"uint256"},{"indexed":false,"internalType":"bool","name":"approved","type":"bool"}],"name":"DisputeResolved","type":"event"}]`

type SyncService struct {
	db        *gorm.DB
	cfg       *config.Config
	client    *ethclient.Client
	contract  common.Address
	parsedABI abi.ABI
	eventMap  map[common.Hash]string
	lastBlock uint64
}

func NewSyncService(db *gorm.DB, cfg *config.Config) *SyncService {
	return &SyncService{
		db:       db,
		cfg:      cfg,
		contract: common.HexToAddress(cfg.ContractAddr),
	}
}

func (s *SyncService) Start() {
	if s.cfg.RPCURL == "" {
		log.Println("[sync] SEPOLIA_RPC_URL not set, skipping sync")
		return
	}

	var err error
	s.client, err = ethclient.Dial(s.cfg.RPCURL)
	if err != nil {
		log.Printf("[sync] Failed to connect to RPC: %v", err)
		return
	}

	s.parsedABI, err = abi.JSON(strings.NewReader(contractABI))
	if err != nil {
		log.Printf("[sync] Failed to parse ABI: %v", err)
		return
	}

	// Build event topic → name lookup map
	s.eventMap = make(map[common.Hash]string)
	for name, ev := range s.parsedABI.Events {
		s.eventMap[ev.ID] = name
	}

	// Full sync on startup
	s.fullSync()

	// Incremental poll every 15s
	ticker := time.NewTicker(15 * time.Second)
	defer ticker.Stop()
	for range ticker.C {
		s.incrementalSync()
	}
}

func (s *SyncService) fullSync() {
	log.Println("[sync] Starting full event sync...")

	header, err := s.client.HeaderByNumber(context.Background(), nil)
	if err != nil {
		log.Printf("[sync] Failed to get latest block: %v", err)
		return
	}
	endBlock := header.Number.Uint64()
	startBlock := uint64(0)
	if endBlock > 100000 {
		startBlock = endBlock - 100000
	}

	s.syncRange(startBlock, endBlock)
	s.lastBlock = endBlock
	log.Printf("[sync] Full sync complete. Last block: %d", endBlock)
}

func (s *SyncService) incrementalSync() {
	header, err := s.client.HeaderByNumber(context.Background(), nil)
	if err != nil {
		return
	}
	currentBlock := header.Number.Uint64()
	if currentBlock <= s.lastBlock {
		return
	}
	s.syncRange(s.lastBlock+1, currentBlock)
	s.lastBlock = currentBlock
}

func (s *SyncService) syncRange(from, to uint64) {
	query := ethereum.FilterQuery{
		FromBlock: new(big.Int).SetUint64(from),
		ToBlock:   new(big.Int).SetUint64(to),
		Addresses: []common.Address{s.contract},
	}

	logs, err := s.client.FilterLogs(context.Background(), query)
	if err != nil {
		log.Printf("[sync] FilterLogs error: %v", err)
		return
	}

	for _, vLog := range logs {
		s.processLog(vLog)
	}
}

func (s *SyncService) processLog(vLog ethTypes.Log) {
	if len(vLog.Topics) == 0 {
		return
	}

	eventName, ok := s.eventMap[vLog.Topics[0]]
	if !ok {
		return
	}

	txHash := vLog.TxHash.Hex()
	blockNum := vLog.BlockNumber

	eventDataJSON, _ := json.Marshal(vLog)
	s.db.Create(&models.TaskEvent{
		TaskID:      s.extractTaskID(vLog),
		EventName:   eventName,
		EventData:   string(eventDataJSON),
		TxHash:      txHash,
		BlockNumber: blockNum,
	})

	switch eventName {
	case "TaskCreated":
		s.handleTaskCreated(vLog)
	case "WorkSubmitted":
		s.handleWorkSubmitted(vLog)
	case "WorkApproved":
		s.handleWorkApproved(vLog)
	case "TaskCancelled":
		s.handleTaskCancelled(vLog)
	case "TaskRefunded":
		s.handleTaskRefunded(vLog)
	case "TaskDisputed":
		s.handleTaskDisputed(vLog)
	case "DisputeResolved":
		s.handleDisputeResolved(vLog)
	}
}

func (s *SyncService) handleTaskCreated(vLog ethTypes.Log) {
	parsed, err := s.parsedABI.Unpack("TaskCreated", vLog.Data)
	if err != nil {
		return
	}

	taskID := vLog.Topics[1].Big().Uint64()
	creator := common.HexToAddress(vLog.Topics[2].Hex())
	reward := parsed[0].(*big.Int)
	title := parsed[1].(string)

	task := models.Task{
		ID:             uint(taskID),
		Creator:        creator.Hex(),
		Reward:         reward.String(),
		Title:          title,
		State:          0,
		CreatedAtBlock: vLog.BlockNumber,
		UpdatedAt:      time.Now(),
	}

	deadline, err := s.getTaskDeadline(taskID)
	if err == nil {
		task.Deadline = deadline
	}

	s.db.Save(&task)
}

func (s *SyncService) handleWorkSubmitted(vLog ethTypes.Log) {
	parsed, err := s.parsedABI.Unpack("WorkSubmitted", vLog.Data)
	if err != nil {
		return
	}

	taskID := vLog.Topics[1].Big().Uint64()
	freelancer := common.HexToAddress(vLog.Topics[2].Hex())
	workLink := parsed[0].(string)

	s.db.Model(&models.Task{}).Where("id = ?", taskID).Updates(map[string]interface{}{
		"freelancer": freelancer.Hex(),
		"work_link":  workLink,
		"state":      1,
		"updated_at": time.Now(),
	})
}

func (s *SyncService) handleWorkApproved(vLog ethTypes.Log) {
	taskID := vLog.Topics[1].Big().Uint64()
	s.db.Model(&models.Task{}).Where("id = ?", taskID).Updates(map[string]interface{}{
		"state":      2,
		"updated_at": time.Now(),
	})
}

func (s *SyncService) handleTaskCancelled(vLog ethTypes.Log) {
	taskID := vLog.Topics[1].Big().Uint64()
	s.db.Model(&models.Task{}).Where("id = ?", taskID).Updates(map[string]interface{}{
		"state":      3,
		"updated_at": time.Now(),
	})
}

func (s *SyncService) handleTaskRefunded(vLog ethTypes.Log) {
	taskID := vLog.Topics[1].Big().Uint64()
	s.db.Model(&models.Task{}).Where("id = ?", taskID).Updates(map[string]interface{}{
		"state":      4,
		"updated_at": time.Now(),
	})
}

func (s *SyncService) handleTaskDisputed(vLog ethTypes.Log) {
	taskID := vLog.Topics[1].Big().Uint64()
	s.db.Model(&models.Task{}).Where("id = ?", taskID).Updates(map[string]interface{}{
		"state":      5,
		"updated_at": time.Now(),
	})
}

func (s *SyncService) handleDisputeResolved(vLog ethTypes.Log) {
	parsed, err := s.parsedABI.Unpack("DisputeResolved", vLog.Data)
	if err != nil {
		return
	}
	taskID := vLog.Topics[1].Big().Uint64()
	approved := parsed[0].(bool)

	newState := 3
	if approved {
		newState = 2
	}

	s.db.Model(&models.Task{}).Where("id = ?", taskID).Updates(map[string]interface{}{
		"state":      newState,
		"updated_at": time.Now(),
	})
}

func (s *SyncService) extractTaskID(vLog ethTypes.Log) uint {
	if len(vLog.Topics) > 1 {
		return uint(vLog.Topics[1].Big().Uint64())
	}
	return 0
}

func (s *SyncService) getTaskDeadline(taskID uint64) (int64, error) {
	taskIDBig := new(big.Int).SetUint64(taskID)
	data, err := s.parsedABI.Pack("tasks", taskIDBig)
	if err != nil {
		return 0, err
	}

	msg := ethereum.CallMsg{
		To:   &s.contract,
		Data: data,
	}

	result, err := s.client.CallContract(context.Background(), msg, nil)
	if err != nil {
		return 0, err
	}

	// Unpack tasks output: (id, creator, freelancer, reward, title, workLink, deadline, state)
	outputDef := abi.Arguments{
		{Type: mustNewType("uint256")},
		{Type: mustNewType("address")},
		{Type: mustNewType("address")},
		{Type: mustNewType("uint256")},
		{Type: mustNewType("string")},
		{Type: mustNewType("string")},
		{Type: mustNewType("uint256")},
		{Type: mustNewType("uint8")},
	}

	values, err := outputDef.Unpack(result)
	if err != nil {
		return 0, err
	}

	deadline := values[6].(*big.Int)
	return deadline.Int64(), nil
}

func mustNewType(t string) abi.Type {
	typ, err := abi.NewType(t, "", nil)
	if err != nil {
		panic(err)
	}
	return typ
}

// StartFullSyncDaemon runs a full sync every 10 minutes as a safeguard
func StartFullSyncDaemon(db *gorm.DB, cfg *config.Config) {
	ticker := time.NewTicker(10 * time.Minute)
	defer ticker.Stop()
	for range ticker.C {
		svc := NewSyncService(db, cfg)
		svc.client, _ = ethclient.Dial(cfg.RPCURL)
		if svc.client == nil {
			continue
		}
		svc.parsedABI, _ = abi.JSON(strings.NewReader(contractABI))
		svc.eventMap = make(map[common.Hash]string)
		for name, ev := range svc.parsedABI.Events {
			svc.eventMap[ev.ID] = name
		}
		svc.fullSync()
		if svc.client != nil {
			svc.client.Close()
		}
	}
}

// PinataResponse is the Pinata pinFileToIPFS response structure
type PinataResponse struct {
	IPFSHash  string `json:"IpfsHash"`
	PinSize   int64  `json:"PinSize"`
	Timestamp string `json:"Timestamp"`
}

var _ = fmt.Sprintf
