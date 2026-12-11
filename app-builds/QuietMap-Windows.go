package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

func main() {
	server, err := startQuietMap()
	if err != nil {
		showError("Не удалось запустить QuietMap. Проверьте, свободен ли локальный порт 47842.")
		return
	}
	if !openQuietMap(localURL) {
		showError("Не удалось открыть QuietMap. Проверьте, установлен ли браузер.")
		return
	}
	if server != nil {
		<-server
	}
}

func openQuietMap(site string) bool {
	for _, directory := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LOCALAPPDATA")} {
		if directory == "" {
			continue
		}
		edge := filepath.Join(directory, "Microsoft", "Edge", "Application", "msedge.exe")
		if _, err := os.Stat(edge); err == nil {
			if exec.Command(edge, "--app="+site).Start() == nil {
				return true
			}
		}
	}
	open := syscall.NewLazyDLL("shell32.dll").NewProc("ShellExecuteW")
	action, _ := syscall.UTF16PtrFromString("open")
	address, _ := syscall.UTF16PtrFromString(site)
	result, _, _ := open.Call(0, uintptr(unsafe.Pointer(action)), uintptr(unsafe.Pointer(address)), 0, 0, 1)
	return result > 32
}

func showError(text string) {
	show := syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW")
	message, _ := syscall.UTF16PtrFromString(text)
	title, _ := syscall.UTF16PtrFromString("QuietMap")
	show.Call(0, uintptr(unsafe.Pointer(message)), uintptr(unsafe.Pointer(title)), 0x10)
}
