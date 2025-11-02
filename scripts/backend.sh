#!/bin/bash

# 获取脚本所在目录
SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

# SFTP和SSH服务器信息
# SERVER="root@124.221.78.5"
SERVER="root@120.27.205.38"
PASSWORD="Fuyujie123!"
# 使用引号确保含有空格或特殊字符的路径被正确处理
BACKEND_LOCAL="${SCRIPT_DIR}/backend"
BACKEND_REMOTE="/my/kenglish/backend/server"

# 函数：清理远程backend目录，保留node_modules
ssh_clean_backend() {
    echo "正在清理远程后端目录..."
    expect << EOF
        set timeout 120
        spawn ssh ${SERVER}
        expect "password:"
        send "${PASSWORD}\r"
        expect "#"
        # 删除backend目录下除node_modules和package-lock.json外的所有文件
        send "find ${BACKEND_REMOTE} -maxdepth 1 -not -name 'node_modules' -not -name 'package-lock.json' -not -path ${BACKEND_REMOTE} -exec rm -rf {} +\r"
        expect "#"
        # 确保node_modules目录存在
        send "mkdir -p ${BACKEND_REMOTE}/node_modules\r"
        expect "#"
        send "exit\r"
        expect eof
EOF
}

# 函数：重启后端Docker容器
restart_backend_container() {
    echo "正在重启后端Docker容器..."
    expect << EOF
        set timeout 120
        spawn ssh ${SERVER}
        expect "password:"
        send "${PASSWORD}\r"
        expect "#"
        # 重启后端容器
        send "docker restart kenglish-backend\r"
        expect "#"
        send "exit\r"
        expect eof
EOF
}

# 检查expect是否安装
if ! command -v expect &> /dev/null; then
    echo "错误：未安装'expect'。请安装（例如在Ubuntu上运行'sudo apt install expect'）。"
    exit 1
fi

# 检查rsync是否安装
if ! command -v rsync &> /dev/null; then
    echo "错误：未安装'rsync'。请安装（例如在Ubuntu上运行'sudo apt install rsync'）。"
    exit 1
fi

# 检查sshpass是否安装
if ! command -v sshpass &> /dev/null; then
    echo "错误：未安装'sshpass'。请安装（例如在Ubuntu上运行'sudo apt install sshpass'）。"
    exit 1
fi

# 检查本地后端目录是否存在
if [ ! -d "${BACKEND_LOCAL}" ]; then
    echo "错误：后端目录 '${BACKEND_LOCAL}' 不存在。"
    exit 1
fi

# 1. 清理远程后端目录
ssh_clean_backend
if [ $? -ne 0 ]; then
    echo "后端目录清理失败。"
    exit 1
fi
echo "后端目录清理完成。"

# 2. 使用rsync上传后端文件，排除node_modules和package-lock.json
echo "正在上传后端文件..."
rsync -avz --exclude 'node_modules' --exclude 'package-lock.json' -e "sshpass -p ${PASSWORD} ssh -o StrictHostKeyChecking=no" "${BACKEND_LOCAL}/" "${SERVER}:${BACKEND_REMOTE}/"
if [ $? -ne 0 ]; then
    echo "后端上传失败。"
    exit 1
fi
echo "后端上传完成。"

# 3. 重启后端Docker容器
restart_backend_container
if [ $? -ne 0 ]; then
    echo "后端Docker容器重启失败。"
    exit 1
fi

echo "后端Docker容器重启完成。" 